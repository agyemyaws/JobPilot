import numpy as np

from app.shared.utils import has_embedding


def test_has_embedding_with_numpy_array():
    assert has_embedding(np.array([0.1, 0.2])) is True


def test_has_embedding_with_none():
    assert has_embedding(None) is False


def test_has_embedding_with_list():
    assert has_embedding([0.1, 0.2]) is True
